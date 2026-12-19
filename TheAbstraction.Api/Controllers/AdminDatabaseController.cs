using System.Data;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TheAbstraction.Infrastructure.Data;

namespace TheAbstraction.Api.Controllers;

[ApiController]
[Authorize(Roles = "admin,Administrator")]
[Route("api/v1/admin/database")]
public sealed class AdminDatabaseController(ApplicationDbContext db) : ControllerBase
{
    private static readonly IReadOnlyDictionary<string, string[]> EditableColumns = new Dictionary<string, string[]>(StringComparer.OrdinalIgnoreCase)
    {
        ["Categories"] = ["Name"],
        ["Products"] = ["Name", "Description", "CategoryId", "OwnerId"],
        ["ProductVariants"] = ["ProductId", "Sku", "Price", "Stock", "SortOrder", "DynamicAttributes"],
        ["SocialPosts"] = ["AuthorId", "Content"],
        ["SocialComments"] = ["PostId", "AuthorId", "Content"],
        ["SocialFriendships"] = ["RequesterId", "AddresseeId", "Status"],
        ["SocialMessages"] = ["SenderId", "RecipientId", "Content"]
    };

    [HttpGet("tables")]
    public async Task<IActionResult> Tables(CancellationToken ct)
    {
        var connection = db.Database.GetDbConnection();
        await db.Database.OpenConnectionAsync(ct);
        var result = new List<object>();
        foreach (var table in EditableColumns)
        {
            await using var command = connection.CreateCommand();
            command.CommandText = $"SELECT COUNT(*) FROM \"{table.Key}\"";
            var count = Convert.ToInt64(await command.ExecuteScalarAsync(ct));
            result.Add(new { name = table.Key, count, editableColumns = table.Value });
        }
        return Ok(result);
    }

    [HttpGet("{table}")]
    public async Task<IActionResult> Rows(string table, [FromQuery] int take = 100, CancellationToken ct = default)
    {
        if (!TryGetColumns(table, out var columns)) return NotFound();
        if (take is < 1 or > 500) return BadRequest(new { error = "take must be between 1 and 500" });
        var connection = db.Database.GetDbConnection();
        await db.Database.OpenConnectionAsync(ct);
        await using var command = connection.CreateCommand();
        command.CommandText = $"SELECT * FROM \"{table}\" ORDER BY \"CreatedDate\" DESC LIMIT @take";
        AddParameter(command, "@take", take);
        await using var reader = await command.ExecuteReaderAsync(ct);
        var rows = new List<Dictionary<string, object?>>();
        while (await reader.ReadAsync(ct))
        {
            var row = new Dictionary<string, object?>();
            for (var index = 0; index < reader.FieldCount; index++)
                row[reader.GetName(index)] = await reader.IsDBNullAsync(index, ct) ? null : reader.GetValue(index);
            rows.Add(row);
        }
        return Ok(new { name = table, editableColumns = columns, rows });
    }

    [HttpPost("{table}")]
    public async Task<IActionResult> Create(string table, [FromBody] Dictionary<string, JsonElement> values, CancellationToken ct)
    {
        if (!TryGetColumns(table, out var columns)) return NotFound();
        if (!TryValidate(values, columns, out var error)) return BadRequest(new { error });
        var id = Guid.NewGuid().ToString();
        var names = new[] { "Id", "CreatedDate", "ModifiedDate" }.Concat(values.Keys).ToArray();
        var parameters = names.Select((_, index) => $"@p{index}").ToArray();
        var now = DateTime.UtcNow.ToString("O");
        var connection = db.Database.GetDbConnection();
        await db.Database.OpenConnectionAsync(ct);
        await using var command = connection.CreateCommand();
        command.CommandText = $"INSERT INTO \"{table}\" ({string.Join(",", names.Select(name => $"\"{name}\""))}) VALUES ({string.Join(",", parameters)})";
        AddParameter(command, parameters[0], id);
        AddParameter(command, parameters[1], now);
        AddParameter(command, parameters[2], now);
        var index = 3;
        foreach (var value in values.Values) AddParameter(command, parameters[index++], ToValue(value));
        try { await command.ExecuteNonQueryAsync(ct); }
        catch (Exception exception) when (exception is Microsoft.Data.Sqlite.SqliteException or DbUpdateException)
        { return Conflict(new { error = "Dữ liệu không hợp lệ hoặc bị trùng khóa." }); }
        return CreatedAtAction(nameof(Rows), new { table }, new { id });
    }

    [HttpPut("{table}/{id}")]
    public async Task<IActionResult> Update(string table, string id, [FromBody] Dictionary<string, JsonElement> values, CancellationToken ct)
    {
        if (!TryGetColumns(table, out var columns)) return NotFound();
        if (!TryValidate(values, columns, out var error)) return BadRequest(new { error });
        if (values.Count == 0) return BadRequest(new { error = "No editable fields were provided." });
        var assignments = values.Keys.Select((column, index) => $"\"{column}\" = @p{index}").ToList();
        assignments.Add("\"ModifiedDate\" = @modified");
        var connection = db.Database.GetDbConnection();
        await db.Database.OpenConnectionAsync(ct);
        await using var command = connection.CreateCommand();
        command.CommandText = $"UPDATE \"{table}\" SET {string.Join(",", assignments)} WHERE \"Id\" = @id";
        var index = 0;
        foreach (var value in values.Values) AddParameter(command, $"@p{index++}", ToValue(value));
        AddParameter(command, "@modified", DateTime.UtcNow.ToString("O"));
        AddParameter(command, "@id", id);
        try
        {
            if (await command.ExecuteNonQueryAsync(ct) == 0) return NotFound();
        }
        catch (Microsoft.Data.Sqlite.SqliteException)
        { return Conflict(new { error = "Dữ liệu không hợp lệ hoặc bị trùng khóa." }); }
        return NoContent();
    }

    [HttpDelete("{table}/{id}")]
    public async Task<IActionResult> Delete(string table, string id, CancellationToken ct)
    {
        if (!TryGetColumns(table, out _)) return NotFound();
        var connection = db.Database.GetDbConnection();
        await db.Database.OpenConnectionAsync(ct);
        await using var command = connection.CreateCommand();
        command.CommandText = $"DELETE FROM \"{table}\" WHERE \"Id\" = @id";
        AddParameter(command, "@id", id);
        try
        {
            if (await command.ExecuteNonQueryAsync(ct) == 0) return NotFound();
        }
        catch (Microsoft.Data.Sqlite.SqliteException)
        { return Conflict(new { error = "Không thể xóa bản ghi đang được dữ liệu khác tham chiếu." }); }
        return NoContent();
    }

    private static bool TryGetColumns(string table, out string[] columns) => EditableColumns.TryGetValue(table, out columns!);

    private static bool TryValidate(Dictionary<string, JsonElement> values, string[] allowedColumns, out string error)
    {
        if (values.Keys.Any(key => !allowedColumns.Contains(key, StringComparer.Ordinal)))
        {
            error = "One or more fields cannot be edited.";
            return false;
        }
        if (values.Count == 0 || values.Values.Any(value => value.ValueKind is JsonValueKind.Undefined or JsonValueKind.Null))
        {
            error = "Provide non-null values for editable fields.";
            return false;
        }
        error = string.Empty;
        return true;
    }

    private static object? ToValue(JsonElement value) => value.ValueKind switch
    {
        JsonValueKind.String => value.GetString(),
        JsonValueKind.Number when value.TryGetInt64(out var number) => number,
        JsonValueKind.Number => value.GetDecimal(),
        JsonValueKind.True => true,
        JsonValueKind.False => false,
        _ => value.GetRawText()
    };

    private static void AddParameter(System.Data.Common.DbCommand command, string name, object? value)
    {
        var parameter = command.CreateParameter();
        parameter.ParameterName = name;
        parameter.Value = value ?? DBNull.Value;
        command.Parameters.Add(parameter);
    }
}

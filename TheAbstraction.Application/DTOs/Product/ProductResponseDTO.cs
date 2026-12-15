using System.Text.Json;

namespace TheAbstraction.Application.DTOs.Product;

public class ProductResponseDTO
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string? SellerId { get; set; }
    public decimal Price { get; set; }
    public int Stock { get; set; }
    public Dictionary<string, JsonElement> Attributes { get; set; } = [];
    public DateTime CreatedDate { get; set; }
    public DateTime ModifiedDate { get; set; }
}

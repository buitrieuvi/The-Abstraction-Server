#nullable enable
namespace TheAbstraction.Application.DTOs.Product;

public class ProductResponseDTO : BaseDTO
{
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string CategoryId { get; set; } = string.Empty;
    public string CategoryName { get; set; } = string.Empty;
    public string? OwnerId { get; set; }
    public string? OwnerName { get; set; }
    public string? OwnerUserName { get; set; }
    public List<ProductVariantResponseDTO> Variants { get; set; } = [];
}

public class ProductVariantResponseDTO
{
    public string Id { get; set; } = string.Empty;
    public string Sku { get; set; } = string.Empty;
    public decimal Price { get; set; }
    public int Stock { get; set; }
    public int SortOrder { get; set; }
    public Dictionary<string, System.Text.Json.JsonElement> Attributes { get; set; } = [];
}

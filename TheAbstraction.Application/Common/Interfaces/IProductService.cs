using TheAbstraction.Application.DTOs.Product;

namespace TheAbstraction.Application.Common.Interfaces;

public interface IProductService
{
    Task<ProductResponseDTO> CreateAsync(string sellerId, ProductWriteRequest request, CancellationToken cancellationToken);
    Task<ProductResponseDTO> UpdateAsync(string sellerId, string id, ProductWriteRequest request, CancellationToken cancellationToken);
    Task<bool> DeleteAsync(string sellerId, string id, CancellationToken cancellationToken);
    Task<ProductResponseDTO> GetAsync(string id, CancellationToken cancellationToken);
    Task<IReadOnlyList<ProductResponseDTO>> GetAllAsync(CancellationToken cancellationToken);
}

public class ProductWriteRequest
{
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public decimal Price { get; set; }
    public int Stock { get; set; }
    public Dictionary<string, System.Text.Json.JsonElement> Attributes { get; set; } = [];
    public List<ProductVariantWriteRequest> Variants { get; set; } = [];
}

public class ProductVariantWriteRequest
{
    public string Sku { get; set; } = string.Empty;
    public decimal Price { get; set; }
    public int Stock { get; set; }
    public Dictionary<string, System.Text.Json.JsonElement> Attributes { get; set; } = [];
}

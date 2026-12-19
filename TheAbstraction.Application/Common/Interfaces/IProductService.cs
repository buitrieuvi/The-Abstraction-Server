#nullable enable
using TheAbstraction.Application.DTOs.Product;

namespace TheAbstraction.Application.Common.Interfaces;

public interface IProductService
{
    Task<ProductResponseDTO> CreateAsync(ProductWriteRequest request, CancellationToken cancellationToken);
    Task<ProductResponseDTO> UpdateAsync(string id, string ownerId, ProductWriteRequest request, CancellationToken cancellationToken);
    Task<bool> DeleteAsync(string id, string ownerId, CancellationToken cancellationToken);
    Task<bool> DeleteVariantAsync(string productId, string variantId, string ownerId, CancellationToken cancellationToken);
    Task<ProductResponseDTO> SortVariantsAsync(string productId, string ownerId, IReadOnlyList<string> variantIds, CancellationToken cancellationToken);
    Task<ProductResponseDTO> GetAsync(string id, CancellationToken cancellationToken);
    Task<IReadOnlyList<ProductResponseDTO>> GetAllAsync(CancellationToken cancellationToken);
    Task<IReadOnlyList<ProductResponseDTO>> GetMineAsync(string ownerId, CancellationToken cancellationToken);
}

public class ProductWriteRequest
{
    public string? OwnerId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string CategoryId { get; set; } = string.Empty;
    public List<ProductVariantWriteRequest> Variants { get; set; } = [];
}

public class ProductVariantWriteRequest
{
    public string Sku { get; set; } = string.Empty;
    public decimal Price { get; set; }
    public int Stock { get; set; }
    public Dictionary<string, System.Text.Json.JsonElement> Attributes { get; set; } = [];
}

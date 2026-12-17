using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using TheAbstraction.Application.Common.Exceptions;
using TheAbstraction.Application.Common.Interfaces;
using TheAbstraction.Application.DTOs.Product;
using TheAbstraction.Domain.Entities;
using TheAbstraction.Infrastructure.Data;

namespace TheAbstraction.Infrastructure.Services;

public class ProductService(ApplicationDbContext context) : IProductService
{
    public async Task<ProductResponseDTO> CreateAsync(string sellerId, ProductWriteRequest request, CancellationToken cancellationToken)
    {
        Validate(request);
        await ValidateSkusAsync(request, null, cancellationToken);
        var product = new Product();
        product.SellerId = sellerId;
        Apply(product, request);
        context.Products.Add(product);
        await context.SaveChangesAsync(cancellationToken);
        return ToResponse(product);
    }

    public async Task<ProductResponseDTO> UpdateAsync(string sellerId, string id, ProductWriteRequest request, CancellationToken cancellationToken)
    {
        Validate(request);
        await ValidateSkusAsync(request, id, cancellationToken);
        var product = await context.Products.Include(x => x.Variants).FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy sản phẩm");
        EnsureOwner(product, sellerId);
        Apply(product, request);
        product.ModifiedDate = DateTime.UtcNow;
        await context.SaveChangesAsync(cancellationToken);
        return ToResponse(product);
    }

    public async Task<bool> DeleteAsync(string sellerId, string id, CancellationToken cancellationToken)
    {
        var product = await context.Products.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (product is null) return false;
        EnsureOwner(product, sellerId);
        context.Products.Remove(product);
        await context.SaveChangesAsync(cancellationToken);
        return true;
    }

    public async Task<ProductResponseDTO> GetAsync(string id, CancellationToken cancellationToken)
    {
        var product = await context.Products.AsNoTracking().Include(x => x.Variants).FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy sản phẩm");
        return ToResponse(product);
    }

    public async Task<IReadOnlyList<ProductResponseDTO>> GetAllAsync(CancellationToken cancellationToken) =>
        await context.Products.AsNoTracking().Include(x => x.Variants).OrderBy(x => x.Name).Select(x => ToResponse(x)).ToListAsync(cancellationToken);

    private static void Validate(ProductWriteRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Name)) throw new BadRequestException("Tên sản phẩm không được để trống");
        if (request.Price < 0) throw new BadRequestException("Giá sản phẩm không được âm");
        if (request.Stock < 0) throw new BadRequestException("Tồn kho không được âm");
        if (request.Attributes.Keys.Any(string.IsNullOrWhiteSpace)) throw new BadRequestException("Tên thuộc tính động không được để trống");
    }

    private async Task ValidateSkusAsync(ProductWriteRequest request, string? productId, CancellationToken cancellationToken)
    {
        var skus = request.Variants.Select(v => v.Sku.Trim()).ToArray();
        if (request.Variants.Any(v => string.IsNullOrWhiteSpace(v.Sku) || v.Price < 0 || v.Stock < 0))
            throw new BadRequestException("SKU, gi� ho?c t?n kho bi?n th? kh�ng h?p l?");
        if (request.Variants.GroupBy(v => v.Sku.Trim(), StringComparer.OrdinalIgnoreCase).Any(g => g.Count() > 1))
            throw new BadRequestException("SKU b? tr�ng trong s?n ph?m");
        var query = context.ProductVariants.AsQueryable();
        if (productId is not null) query = query.Where(v => v.ProductId != productId);
        if (skus.Length > 0 && await query.AnyAsync(v => skus.Contains(v.Sku), cancellationToken))
            throw new BadRequestException("SKU d� du?c s? d?ng");
    }

    private static void EnsureOwner(Product product, string sellerId)
    {
        if (!string.Equals(product.SellerId, sellerId, StringComparison.Ordinal))
            throw new ForbiddenAccessException("Bạn chỉ có thể sửa hoặc xóa sản phẩm do mình đăng bán");
    }

    private static void Apply(Product product, ProductWriteRequest request)
    {
        product.Name = request.Name.Trim();
        product.Description = request.Description ?? string.Empty;
        product.Category = request.Category ?? string.Empty;
        product.Price = request.Price;
        product.Stock = request.Stock;
        product.DynamicAttributes = JsonSerializer.Serialize(request.Attributes);
        product.Variants.Clear();
        foreach (var variant in request.Variants)
            product.Variants.Add(new ProductVariant { Sku = variant.Sku.Trim(), Price = variant.Price, Stock = variant.Stock, DynamicAttributes = JsonSerializer.Serialize(variant.Attributes) });
    }

    private static ProductResponseDTO ToResponse(Product product)
    {
        Dictionary<string, JsonElement> attributes;
        try { attributes = JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(product.DynamicAttributes) ?? []; }
        catch (JsonException) { attributes = []; }
        return new ProductResponseDTO
        {
            Id = product.Id, Name = product.Name, Description = product.Description, Category = product.Category, SellerId = product.SellerId,
            Price = product.Price, Stock = product.Stock, Attributes = attributes,
            CreatedDate = product.CreatedDate, ModifiedDate = product.ModifiedDate,
            Variants = product.Variants.Select(v => new ProductVariantResponseDTO { Id = v.Id, Sku = v.Sku, Price = v.Price, Stock = v.Stock, Attributes = DeserializeAttributes(v.DynamicAttributes) }).ToList()
        };
    }

    private static Dictionary<string, JsonElement> DeserializeAttributes(string json)
    {
        try { return JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(json) ?? []; }
        catch (JsonException) { return []; }
    }
}

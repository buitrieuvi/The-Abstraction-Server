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
        var product = await context.Products.FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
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
        var product = await context.Products.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy sản phẩm");
        return ToResponse(product);
    }

    public async Task<IReadOnlyList<ProductResponseDTO>> GetAllAsync(CancellationToken cancellationToken) =>
        await context.Products.AsNoTracking().OrderBy(x => x.Name).Select(x => ToResponse(x)).ToListAsync(cancellationToken);

    private static void Validate(ProductWriteRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Name)) throw new BadRequestException("Tên sản phẩm không được để trống");
        if (request.Price < 0) throw new BadRequestException("Giá sản phẩm không được âm");
        if (request.Stock < 0) throw new BadRequestException("Tồn kho không được âm");
        if (request.Attributes.Keys.Any(string.IsNullOrWhiteSpace)) throw new BadRequestException("Tên thuộc tính động không được để trống");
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
            CreatedDate = product.CreatedDate, ModifiedDate = product.ModifiedDate
        };
    }
}

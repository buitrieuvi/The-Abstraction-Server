namespace TheAbstraction.Domain.Entities;

public class Product : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string SellerId { get; set; } = string.Empty;
    public decimal Price { get; set; }
    public int Stock { get; set; }
    public string DynamicAttributes { get; set; } = "{}";
    public List<ProductVariant> Variants { get; set; } = [];
}

public class ProductVariant : BaseEntity
{
    public string ProductId { get; set; } = string.Empty;
    public Product Product { get; set; } = null!;
    public string Sku { get; set; } = string.Empty;
    public decimal Price { get; set; }
    public int Stock { get; set; }
    public string DynamicAttributes { get; set; } = "{}";
}

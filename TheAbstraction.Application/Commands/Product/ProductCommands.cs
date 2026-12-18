using MediatR;
using TheAbstraction.Application.Common.Interfaces;
using TheAbstraction.Application.DTOs.Product;

namespace TheAbstraction.Application.Commands.Product;

public class CreateProductCommand : ProductWriteRequest, IRequest<ProductResponseDTO> { }
public class UpdateProductCommand : ProductWriteRequest, IRequest<ProductResponseDTO> { public string Id { get; set; } = string.Empty; }
public record DeleteProductCommand(string Id) : IRequest<bool>;
public record DeleteProductVariantCommand(string ProductId, string VariantId) : IRequest<bool>;
public record SortProductVariantsCommand(string ProductId, IReadOnlyList<string> VariantIds) : IRequest<ProductResponseDTO>;

public class CreateProductCommandHandler(IProductService service) : IRequestHandler<CreateProductCommand, ProductResponseDTO>
{
    public Task<ProductResponseDTO> Handle(CreateProductCommand request, CancellationToken cancellationToken) => service.CreateAsync(request, cancellationToken);
}

public class UpdateProductCommandHandler(IProductService service) : IRequestHandler<UpdateProductCommand, ProductResponseDTO>
{
    public Task<ProductResponseDTO> Handle(UpdateProductCommand request, CancellationToken cancellationToken) => service.UpdateAsync(request.Id, request, cancellationToken);
}

public class DeleteProductCommandHandler(IProductService service) : IRequestHandler<DeleteProductCommand, bool>
{
    public Task<bool> Handle(DeleteProductCommand request, CancellationToken cancellationToken) => service.DeleteAsync(request.Id, cancellationToken);
}

public class DeleteProductVariantCommandHandler(IProductService service) : IRequestHandler<DeleteProductVariantCommand, bool>
{
    public Task<bool> Handle(DeleteProductVariantCommand request, CancellationToken cancellationToken) => service.DeleteVariantAsync(request.ProductId, request.VariantId, cancellationToken);
}

public class SortProductVariantsCommandHandler(IProductService service) : IRequestHandler<SortProductVariantsCommand, ProductResponseDTO>
{
    public Task<ProductResponseDTO> Handle(SortProductVariantsCommand request, CancellationToken cancellationToken) => service.SortVariantsAsync(request.ProductId, request.VariantIds, cancellationToken);
}

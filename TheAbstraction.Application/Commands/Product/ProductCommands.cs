using MediatR;
using TheAbstraction.Application.Common.Interfaces;
using TheAbstraction.Application.DTOs.Product;

namespace TheAbstraction.Application.Commands.Product;

public class CreateProductCommand : ProductWriteRequest, IRequest<ProductResponseDTO> { public string SellerId { get; set; } = string.Empty; }
public class UpdateProductCommand : ProductWriteRequest, IRequest<ProductResponseDTO> { public string Id { get; set; } = string.Empty; public string SellerId { get; set; } = string.Empty; }
public record DeleteProductCommand(string Id, string SellerId) : IRequest<bool>;

public class CreateProductCommandHandler(IProductService service) : IRequestHandler<CreateProductCommand, ProductResponseDTO>
{
    public Task<ProductResponseDTO> Handle(CreateProductCommand request, CancellationToken cancellationToken) => service.CreateAsync(request.SellerId, request, cancellationToken);
}

public class UpdateProductCommandHandler(IProductService service) : IRequestHandler<UpdateProductCommand, ProductResponseDTO>
{
    public Task<ProductResponseDTO> Handle(UpdateProductCommand request, CancellationToken cancellationToken) => service.UpdateAsync(request.SellerId, request.Id, request, cancellationToken);
}

public class DeleteProductCommandHandler(IProductService service) : IRequestHandler<DeleteProductCommand, bool>
{
    public Task<bool> Handle(DeleteProductCommand request, CancellationToken cancellationToken) => service.DeleteAsync(request.SellerId, request.Id, cancellationToken);
}

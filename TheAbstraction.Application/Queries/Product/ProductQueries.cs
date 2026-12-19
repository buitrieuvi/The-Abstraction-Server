using MediatR;
using TheAbstraction.Application.Common.Interfaces;
using TheAbstraction.Application.DTOs.Product;

namespace TheAbstraction.Application.Queries.Product;

public record GetProductQuery(string Id) : IRequest<ProductResponseDTO>;
public record GetAllProductsQuery : IRequest<IReadOnlyList<ProductResponseDTO>>;
public record GetMyProductsQuery(string OwnerId) : IRequest<IReadOnlyList<ProductResponseDTO>>;

public class GetProductQueryHandler(IProductService service) : IRequestHandler<GetProductQuery, ProductResponseDTO>
{
    public Task<ProductResponseDTO> Handle(GetProductQuery request, CancellationToken cancellationToken) => service.GetAsync(request.Id, cancellationToken);
}

public class GetAllProductsQueryHandler(IProductService service) : IRequestHandler<GetAllProductsQuery, IReadOnlyList<ProductResponseDTO>>
{
    public Task<IReadOnlyList<ProductResponseDTO>> Handle(GetAllProductsQuery request, CancellationToken cancellationToken) => service.GetAllAsync(cancellationToken);
}

public class GetMyProductsQueryHandler(IProductService service) : IRequestHandler<GetMyProductsQuery, IReadOnlyList<ProductResponseDTO>>
{
    public Task<IReadOnlyList<ProductResponseDTO>> Handle(GetMyProductsQuery request, CancellationToken cancellationToken) => service.GetMineAsync(request.OwnerId, cancellationToken);
}

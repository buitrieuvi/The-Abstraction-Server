using MediatR;
using TheAbstraction.Application.Common.Interfaces;
using TheAbstraction.Application.DTOs.Category;

namespace TheAbstraction.Application.Queries.Category;

public record GetCategoryQuery(string Id) : IRequest<CategoryResponseDTO>;
public record GetAllCategoriesQuery : IRequest<IReadOnlyList<CategoryResponseDTO>>;

public class GetCategoryQueryHandler(ICategoryService service) : IRequestHandler<GetCategoryQuery, CategoryResponseDTO>
{
    public Task<CategoryResponseDTO> Handle(GetCategoryQuery request, CancellationToken cancellationToken) => service.GetAsync(request.Id, cancellationToken);
}

public class GetAllCategoriesQueryHandler(ICategoryService service) : IRequestHandler<GetAllCategoriesQuery, IReadOnlyList<CategoryResponseDTO>>
{
    public Task<IReadOnlyList<CategoryResponseDTO>> Handle(GetAllCategoriesQuery request, CancellationToken cancellationToken) => service.GetAllAsync(cancellationToken);
}

using MediatR;
using TheAbstraction.Application.Common.Interfaces;
using TheAbstraction.Application.DTOs.Category;

namespace TheAbstraction.Application.Commands.Category;

public class CreateCategoryCommand : CategoryWriteRequest, IRequest<CategoryResponseDTO> { }
public class UpdateCategoryCommand : CategoryWriteRequest, IRequest<CategoryResponseDTO> { public string Id { get; set; } = string.Empty; }
public record DeleteCategoryCommand(string Id) : IRequest<bool>;

public class CreateCategoryCommandHandler(ICategoryService service) : IRequestHandler<CreateCategoryCommand, CategoryResponseDTO>
{
    public Task<CategoryResponseDTO> Handle(CreateCategoryCommand request, CancellationToken cancellationToken) => service.CreateAsync(request, cancellationToken);
}

public class UpdateCategoryCommandHandler(ICategoryService service) : IRequestHandler<UpdateCategoryCommand, CategoryResponseDTO>
{
    public Task<CategoryResponseDTO> Handle(UpdateCategoryCommand request, CancellationToken cancellationToken) => service.UpdateAsync(request.Id, request, cancellationToken);
}

public class DeleteCategoryCommandHandler(ICategoryService service) : IRequestHandler<DeleteCategoryCommand, bool>
{
    public Task<bool> Handle(DeleteCategoryCommand request, CancellationToken cancellationToken) => service.DeleteAsync(request.Id, cancellationToken);
}

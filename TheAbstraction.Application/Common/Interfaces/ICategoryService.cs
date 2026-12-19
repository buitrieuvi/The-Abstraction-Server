using TheAbstraction.Application.DTOs.Category;

namespace TheAbstraction.Application.Common.Interfaces;

public interface ICategoryService
{
    Task<IReadOnlyList<CategoryResponseDTO>> GetAllAsync(CancellationToken cancellationToken);
    Task<CategoryResponseDTO> GetAsync(string id, CancellationToken cancellationToken);
    Task<CategoryResponseDTO> CreateAsync(CategoryWriteRequest request, CancellationToken cancellationToken);
    Task<CategoryResponseDTO> UpdateAsync(string id, CategoryWriteRequest request, CancellationToken cancellationToken);
    Task<bool> DeleteAsync(string id, CancellationToken cancellationToken);
}

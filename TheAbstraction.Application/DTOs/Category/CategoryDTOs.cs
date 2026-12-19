using TheAbstraction.Application.DTOs;

namespace TheAbstraction.Application.DTOs.Category;

public class CategoryResponseDTO : BaseDTO
{
    public string Name { get; set; } = string.Empty;
}

public class CategoryWriteRequest
{
    public string Name { get; set; } = string.Empty;
}

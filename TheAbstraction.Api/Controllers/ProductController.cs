using MediatR;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using System.Security.Claims;
using TheAbstraction.Application.Commands.Product;
using TheAbstraction.Application.DTOs.Product;
using TheAbstraction.Application.Queries.Product;

namespace TheAbstraction.Api.Controllers;

[Route("api/v1/products")]
[ApiController]
public class ProductController(IMediator mediator) : ControllerBase
{
    private string CurrentUserId => User.FindFirstValue(ClaimTypes.NameIdentifier)
        ?? User.FindFirstValue("UserId")
        ?? throw new UnauthorizedAccessException("User ID claim is missing");

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<ProductResponseDTO>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken) => Ok(await mediator.Send(new GetAllProductsQuery(), cancellationToken));

    [HttpGet("mine")]
    [Authorize]
    public async Task<IActionResult> GetMine(CancellationToken cancellationToken) => Ok(await mediator.Send(new GetMyProductsQuery(CurrentUserId), cancellationToken));

    [HttpGet("{id}")]
    [ProducesResponseType(typeof(ProductResponseDTO), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetById(string id, CancellationToken cancellationToken) => Ok(await mediator.Send(new GetProductQuery(id), cancellationToken));

    [HttpPost]
    [Authorize]
    [ProducesResponseType(typeof(ProductResponseDTO), StatusCodes.Status201Created)]
    public async Task<IActionResult> Create([FromBody] CreateProductCommand command, CancellationToken cancellationToken)
    {
        command.OwnerId = CurrentUserId;
        var result = await mediator.Send(command, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = result.Id }, result);
    }

    [HttpPut("{id}")]
    [Authorize]
    [ProducesResponseType(typeof(ProductResponseDTO), StatusCodes.Status200OK)]
    public async Task<IActionResult> Update(string id, [FromBody] UpdateProductCommand command, CancellationToken cancellationToken)
    {
        command.Id = id;
        command.OwnerId = CurrentUserId;
        return Ok(await mediator.Send(command, cancellationToken));
    }

    [HttpDelete("{id}")]
    [Authorize]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(string id, CancellationToken cancellationToken)
    {
        var deleted = await mediator.Send(new DeleteProductCommand(id, CurrentUserId), cancellationToken);
        return deleted ? NoContent() : NotFound();
    }

    [HttpDelete("{productId}/variants/{variantId}")]
    [Authorize]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> DeleteVariant(string productId, string variantId, CancellationToken cancellationToken)
    {
        var deleted = await mediator.Send(new DeleteProductVariantCommand(productId, variantId, CurrentUserId), cancellationToken);
        return deleted ? NoContent() : NotFound();
    }

    [HttpPut("{id}/variants/order")]
    [Authorize]
    [ProducesResponseType(typeof(ProductResponseDTO), StatusCodes.Status200OK)]
    public async Task<IActionResult> SortVariants(string id, [FromBody] SortProductVariantsRequest request, CancellationToken cancellationToken) =>
        Ok(await mediator.Send(new SortProductVariantsCommand(id, CurrentUserId, request.VariantIds), cancellationToken));
}

public class SortProductVariantsRequest
{
    public List<string> VariantIds { get; set; } = [];
}

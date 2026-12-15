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
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<ProductResponseDTO>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken) =>
        Ok(await mediator.Send(new GetAllProductsQuery(), cancellationToken));

    [HttpGet("{id}")]
    [ProducesResponseType(typeof(ProductResponseDTO), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetById(string id, CancellationToken cancellationToken) =>
        Ok(await mediator.Send(new GetProductQuery(id), cancellationToken));

    [HttpPost]
    [Authorize]
    [ProducesResponseType(typeof(ProductResponseDTO), StatusCodes.Status201Created)]
    public async Task<IActionResult> Create([FromBody] CreateProductCommand command, CancellationToken cancellationToken)
    {
        command.SellerId = GetCurrentUserId();
        var result = await mediator.Send(command, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = result.Id }, result);
    }

    [HttpPut("{id}")]
    [Authorize]
    [ProducesResponseType(typeof(ProductResponseDTO), StatusCodes.Status200OK)]
    public async Task<IActionResult> Update(string id, [FromBody] UpdateProductCommand command, CancellationToken cancellationToken)
    {
        command.Id = id;
        command.SellerId = GetCurrentUserId();
        return Ok(await mediator.Send(command, cancellationToken));
    }

    [HttpDelete("{id}")]
    [Authorize]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(string id, CancellationToken cancellationToken)
    {
        var deleted = await mediator.Send(new DeleteProductCommand(id, GetCurrentUserId()), cancellationToken);
        return deleted ? NoContent() : NotFound();
    }

    private string GetCurrentUserId() =>
        User.FindFirstValue(ClaimTypes.NameIdentifier)
        ?? throw new UnauthorizedAccessException("Không xác định được tài khoản đăng nhập");
}

using System.ComponentModel.DataAnnotations;

namespace FitnessClubApp.Models;

public class Brand
{
    public int BrandId { get; set; }
    public string BrandName { get; set; } = "";
    public string? Country { get; set; }
}

public class Zone
{
    public int ZoneId { get; set; }
    public string ZoneName { get; set; } = "";
    public string? Description { get; set; }
}

public class Service
{
    public int ServiceId { get; set; }
    public string ServiceName { get; set; } = "";
    public decimal Cost { get; set; }
    public int AvailableSlots { get; set; }
    public string? Description { get; set; }
    public int? BrandId { get; set; }
    public string? BrandName { get; set; }
    public int? ZoneId { get; set; }
    public string? ZoneName { get; set; }
}

public class Sale
{
    public int SaleId { get; set; }
    public int CheckNo { get; set; }
    public DateTime SaleDate { get; set; }
    public int Quantity { get; set; }
    public decimal Total { get; set; }
}

/// <summary>Послуга разом з усіма її продажами.</summary>
public class ServiceDetails : Service
{
    public List<Sale> Sales { get; set; } = [];
}

// ---------- Дані, які надсилає клієнт під час додавання та редагування ----------

public record BrandData([Required, StringLength(50)] string BrandName, [StringLength(30)] string? Country);

public record ZoneData([Required, StringLength(50)] string ZoneName, [StringLength(100)] string? Description);

public record ServiceData(
    [Required, StringLength(100)] string ServiceName,
    [Required, Range(0, 99999999.99)] decimal? Cost,
    [Required, Range(0, int.MaxValue)] int? AvailableSlots,
    int? BrandId,
    int? ZoneId,
    [StringLength(250)] string? Description);

public record NewSale([Required] int? CheckNo, int ServiceId, [Required] DateOnly? SaleDate, int Quantity);

public record SaleData([Required] int? CheckNo, [Required] DateOnly? SaleDate, int Quantity);

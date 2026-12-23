using System.Data;
using FitnessClubApp;
using Microsoft.Data.SqlClient;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddSwaggerGen();

// На кожен запит створюється своє підключення до SQL Server
builder.Services.AddScoped<IDbConnection>(_ =>
    new SqlConnection(builder.Configuration.GetConnectionString("FitnessClub")));

// Перетворює помилки SQL Server на зрозумілі відповіді API
builder.Services.AddExceptionHandler<SqlExceptionHandler>();
builder.Services.AddProblemDetails();

var app = builder.Build();

app.UseExceptionHandler();

app.UseSwagger();
app.UseSwaggerUI();      // http://localhost:5080/swagger

app.UseDefaultFiles();   // front-end з папки wwwroot
app.UseStaticFiles();

app.MapControllers();
app.Run();

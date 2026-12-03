using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using SRBD_Proj_Baranov.Auth;
using SRBD_Proj_Baranov.Data;
using SRBD_Proj_Baranov.Middleware;
using SRBD_Proj_Baranov.Repositories;

namespace SRBD_Proj_Baranov;

public class Program
{
    public static async Task Main(string[] args)
    {
        var builder = WebApplication.CreateBuilder(args);

        builder.Services.AddSingleton<SqlConnectionFactory>();
        builder.Services.AddScoped<PlayersRepository>();
        builder.Services.AddScoped<GamesRepository>();
        builder.Services.AddScoped<SessionsRepository>();
        builder.Services.AddScoped<StatsRepository>();
        builder.Services.AddScoped<UsersRepository>();
        builder.Services.AddScoped<DataSeeder>();

        var jwtSection = builder.Configuration.GetSection("Jwt");
        builder.Services.Configure<JwtOptions>(jwtSection);
        builder.Services.AddSingleton<JwtTokenService>();
        var jwt = jwtSection.Get<JwtOptions>() ?? new JwtOptions();
        if (jwt.Key.Length < 32)
            throw new InvalidOperationException("Jwt:Key must be at least 32 characters.");

        builder.Services
            .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(o =>
            {
                o.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidIssuer = jwt.Issuer,
                    ValidAudience = jwt.Audience,
                    IssuerSigningKey = jwt.SigningKey(),
                    ValidateIssuerSigningKey = true,
                    ClockSkew = TimeSpan.FromMinutes(1)
                };
            });
        builder.Services.AddAuthorization(o =>
            o.FallbackPolicy = new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build());

        builder.Services.AddCors(o => o.AddDefaultPolicy(p => p
            .WithOrigins(builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? [])
            .AllowAnyHeader()
            .AllowAnyMethod()));

        builder.Services.AddControllers()
            .ConfigureApiBehaviorOptions(o =>
            {
                o.ClientErrorMapping[StatusCodes.Status400BadRequest].Title = "Неправильний запит.";
                o.ClientErrorMapping[StatusCodes.Status401Unauthorized].Title = "Потрібно увійти.";
                o.ClientErrorMapping[StatusCodes.Status403Forbidden].Title = "У вас немає прав на цю дію.";
                o.ClientErrorMapping[StatusCodes.Status404NotFound].Title = "Не знайдено.";
                o.ClientErrorMapping[StatusCodes.Status409Conflict].Title = "Конфлікт даних.";
            })
            .AddJsonOptions(o =>
            {
                o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
                o.JsonSerializerOptions.Converters.Add(new UtcDateTimeConverter());
            });
        builder.Services.AddEndpointsApiExplorer();
        builder.Services.AddSwaggerGen(c =>
        {
            c.SwaggerDoc("v1", new OpenApiInfo { Title = "Board Game Tracker API", Version = "v1" });
            c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
            {
                Type = SecuritySchemeType.Http,
                Scheme = "bearer",
                BearerFormat = "JWT",
                In = ParameterLocation.Header
            });
            c.AddSecurityRequirement(new OpenApiSecurityRequirement
            {
                [new OpenApiSecurityScheme { Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" } }] = []
            });
        });

        var app = builder.Build();

        app.UseMiddleware<DbExceptionMiddleware>();

        if (app.Environment.IsDevelopment())
        {
            app.UseSwagger();
            app.UseSwaggerUI();
        }

        app.UseCors();
        app.UseAuthentication();
        app.UseAuthorization();
        app.MapControllers();

        await DataSeeder.RunAsync(app.Services);
        await app.RunAsync();
    }
}

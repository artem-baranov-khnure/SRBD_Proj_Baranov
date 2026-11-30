using Microsoft.Data.SqlClient;

namespace SRBD_Proj_Baranov.Data;

public class SqlConnectionFactory(IConfiguration configuration)
{
    private readonly string _connectionString = configuration.GetConnectionString("Default")
        ?? throw new InvalidOperationException("Connection string 'Default' is not configured.");

    public SqlConnection Create() => new(_connectionString);
}

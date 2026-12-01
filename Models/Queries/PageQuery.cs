namespace SRBD_Proj_Baranov.Models;

public class PageQuery
{
    private int _page = 1;
    private int _pageSize = 12;

    public int Page { get => _page; set => _page = Math.Max(1, value); }
    public int PageSize { get => _pageSize; set => _pageSize = Math.Clamp(value, 1, 100); }

    public static string? Term(string? search) => string.IsNullOrWhiteSpace(search) ? null : search.Trim();
}

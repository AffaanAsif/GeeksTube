vector<vector<int>> rotateImage(vector<vector<int>> grid) {
    int n = grid.size(); //@2
    for (int r = 0; r < n; r++) //@3
        for (int c = r + 1; c < n; c++) //@4
            swap(grid[r][c], grid[c][r]); //@5
    for (int r = 0; r < n; r++) //@6
        reverse(grid[r].begin(), grid[r].end()); //@7
    return grid; //@8
}
--- show(rotateImage({{1,2,3},{4,5,6},{7,8,9}}));

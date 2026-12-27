vector<vector<int>> nextGeneration(vector<vector<int>> grid) {
    int h = grid.size(), w = grid[0].size(); //@2
    vector<vector<int>> fresh(h, vector<int>(w, 0)); //@3
    for (int r = 0; r < h; r++) //@4
        for (int c = 0; c < w; c++) { //@5
            int near = -grid[r][c]; //@6
            for (int y = max(0, r - 1); y < min(h, r + 2); y++)
                for (int x = max(0, c - 1); x < min(w, c + 2); x++)
                    near += grid[y][x];
            if (near == 3 || (near == 2 && grid[r][c])) //@7
                fresh[r][c] = 1; //@8
        }
    return fresh; //@9
}
--- show(nextGeneration({{0,1,0},{0,1,0},{0,1,0}}));

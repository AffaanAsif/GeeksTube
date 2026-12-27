vector<vector<int>> setZeroes(vector<vector<int>> grid) {
    set<int> rows, cols; //@2
    for (int r = 0; r < grid.size(); r++) //@3
        for (int c = 0; c < grid[0].size(); c++) //@4
            if (grid[r][c] == 0) { //@5
                rows.insert(r); //@6
                cols.insert(c); //@7
            }
    for (int r = 0; r < grid.size(); r++) //@8
        for (int c = 0; c < grid[0].size(); c++) //@9
            if (rows.count(r) || cols.count(c)) //@10
                grid[r][c] = 0; //@11
    return grid; //@12
}
--- show(setZeroes({{1,2,3,4},{5,0,7,8},{9,1,2,3}}));

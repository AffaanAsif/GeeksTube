vector<int> spiral(vector<vector<int>> grid) {
    vector<int> out; //@2
    int top = 0, bottom = grid.size() - 1, left = 0, right = grid[0].size() - 1; //@3
    while (top <= bottom && left <= right) { //@4
        for (int c = left; c <= right; c++) //@5
            out.push_back(grid[top][c]); //@6
        top++; //@7
        for (int r = top; r <= bottom; r++) //@8
            out.push_back(grid[r][right]); //@9
        right--; //@10
        if (top <= bottom) { //@11
            for (int c = right; c >= left; c--) //@12
                out.push_back(grid[bottom][c]); //@13
            bottom--; //@14
        }
        if (left <= right) { //@15
            for (int r = bottom; r >= top; r--) //@16
                out.push_back(grid[r][left]); //@17
            left++; //@18
        }
    }
    return out; //@19
}
--- show(spiral({{1,2,3,4},{5,6,7,8},{9,10,11,12}}));

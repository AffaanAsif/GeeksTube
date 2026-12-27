vector<vector<int>> insertInterval(vector<vector<int>> ranges, vector<int> add) {
    vector<vector<int>> out; //@2
    int i = 0, n = ranges.size();
    while (i < n && ranges[i][1] < add[0]) { //@3
        out.push_back(ranges[i]); //@4
        i++; //@5
    }
    while (i < n && ranges[i][0] <= add[1]) { //@6
        add = {min(add[0], ranges[i][0]), max(add[1], ranges[i][1])}; //@7
        i++; //@8
    }
    out.push_back(add); //@9
    while (i < n) { //@10
        out.push_back(ranges[i]); //@11
        i++; //@12
    }
    return out; //@13
}
--- show(insertInterval({{1,2},{3,5},{6,7},{8,10},{12,16}},{4,8}));

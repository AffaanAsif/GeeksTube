vector<vector<int>> mergeIntervals(vector<vector<int>> ranges) {
    sort(ranges.begin(), ranges.end()); //@2
    vector<vector<int>> merged = {ranges[0]}; //@3
    for (int i = 1; i < ranges.size(); i++) { //@4
        int start = ranges[i][0], end = ranges[i][1];
        vector<int>& last = merged.back(); //@5
        if (start <= last[1]) //@6
            last[1] = max(last[1], end); //@7
        else //@8
            merged.push_back({start, end}); //@9
    }
    return merged; //@10
}
--- show(mergeIntervals({{1,3},{8,10},{2,6},{15,18},{9,12}}));

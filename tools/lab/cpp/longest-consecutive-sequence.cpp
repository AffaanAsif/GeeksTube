int longestRun(vector<int> nums) {
    unordered_set<int> have(nums.begin(), nums.end()); //@2
    int best = 0;
    for (int x : have) { //@3
        if (have.count(x - 1)) //@4
            continue; //@5
        int end = x; //@6
        while (have.count(end + 1)) //@7
            end++; //@8
        best = max(best, end - x + 1); //@9
    }
    return best; //@10
}
--- show(longestRun({100,4,200,1,3,2}));

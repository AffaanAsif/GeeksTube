int countRuns(vector<int> nums, int k) {
    unordered_map<int, int> seen = {{0, 1}}; //@2
    int total = 0, count = 0;
    for (int x : nums) { //@3
        total += x; //@4
        int need = total - k; //@5
        if (seen.count(need)) //@6
            count += seen[need]; //@7
        seen[total]++; //@8
    }
    return count; //@9
}
--- show(countRuns({1,2,3,-3,1,2},3));

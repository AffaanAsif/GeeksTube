vector<int> windowMax(vector<int> nums, int k) {
    deque<int> line; //@4
    vector<int> out;
    for (int i = 0; i < nums.size(); i++) { //@5
        while (!line.empty() && nums[line.back()] <= nums[i]) //@6
            line.pop_back(); //@7
        line.push_back(i); //@8
        if (line.front() == i - k) //@9
            line.pop_front(); //@10
        if (i >= k - 1) //@11
            out.push_back(nums[line.front()]); //@12
    }
    return out; //@13
}
--- show(windowMax({1,3,-1,-3,5,3,6,7},3));

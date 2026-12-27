int maxSubarray(vector<int> nums) {
    int best = nums[0], current = nums[0]; //@2
    for (int i = 1; i < nums.size(); i++) { //@3
        current = max(nums[i], current + nums[i]); //@4
        best = max(best, current); //@5
    }
    return best; //@6
}
--- show(maxSubarray({-2,1,-3,4,-1,2,1,-5,4}));

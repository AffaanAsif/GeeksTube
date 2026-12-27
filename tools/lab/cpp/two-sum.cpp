vector<int> twoSum(vector<int> nums, int target) { //@1
    unordered_map<int, int> seen; //@2
    for (int i = 0; i < nums.size(); i++) { //@3
        int need = target - nums[i]; //@4
        if (seen.count(need)) //@5
            return {seen[need], i}; //@6
        seen[nums[i]] = i; //@7
    }
    return {};
}
--- show(twoSum({3,8,11,2,15,7},9));

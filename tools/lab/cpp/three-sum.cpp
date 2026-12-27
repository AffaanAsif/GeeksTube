vector<vector<int>> threeSum(vector<int> nums) {
    sort(nums.begin(), nums.end()); //@2
    vector<vector<int>> found; //@3
    for (int i = 0; i + 2 < nums.size(); i++) { //@4
        if (i > 0 && nums[i] == nums[i - 1]) //@5
            continue; //@6
        int lo = i + 1, hi = nums.size() - 1; //@7
        while (lo < hi) { //@8
            int total = nums[i] + nums[lo] + nums[hi]; //@9
            if (total < 0) //@10
                lo++; //@11
            else if (total > 0) //@12
                hi--; //@13
            else { //@14
                found.push_back({nums[i], nums[lo], nums[hi]}); //@15
                lo++; //@16
                while (lo < hi && nums[lo] == nums[lo - 1]) //@17
                    lo++; //@18
            }
        }
    }
    return found; //@19
}
--- show(threeSum({-1,0,1,2,-1,-4}));

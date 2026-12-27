vector<vector<int>> fourSum(vector<int> nums, int target) {
    sort(nums.begin(), nums.end()); //@2
    int n = nums.size(); //@3
    vector<vector<int>> found;
    for (int a = 0; a < n - 3; a++) { //@4
        for (int b = a + 1; b < n - 2; b++) { //@5
            int lo = b + 1, hi = n - 1; //@6
            while (lo < hi) { //@7
                int total = nums[a] + nums[b] + nums[lo] + nums[hi]; //@8
                if (total == target) //@9
                    found.push_back({nums[a], nums[b], nums[lo], nums[hi]}); //@10
                if (total < target) //@11
                    lo++; //@12
                else //@13
                    hi--; //@14
            }
        }
    }
    return found; //@15
}
--- show(fourSum({1,0,-1,0,-2,2},0));

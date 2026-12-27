vector<int> productExceptSelf(vector<int> nums) {
    int n = nums.size(); //@2
    vector<int> out(n, 1); //@3
    int left = 1; //@4
    for (int i = 0; i < n; i++) { //@5
        out[i] = left; //@6
        left *= nums[i]; //@7
    }
    int right = 1; //@8
    for (int i = n - 1; i >= 0; i--) { //@9
        out[i] *= right; //@10
        right *= nums[i]; //@11
    }
    return out; //@12
}
--- show(productExceptSelf({1,2,3,4}));

int trap(vector<int> h) {
    int lo = 0, hi = h.size() - 1; //@2
    int leftMax = 0, rightMax = 0, water = 0; //@3
    while (lo < hi) { //@4
        if (h[lo] < h[hi]) { //@5
            leftMax = max(leftMax, h[lo]); //@6
            water += leftMax - h[lo]; //@7
            lo++; //@8
        } else { //@9
            rightMax = max(rightMax, h[hi]); //@10
            water += rightMax - h[hi]; //@11
            hi--; //@12
        }
    }
    return water; //@13
}
--- show(trap({0,1,0,2,1,0,1,3,2,1,2,1}));

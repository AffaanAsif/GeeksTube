vector<int> rotateArray(vector<int> a, int k) {
    auto flip = [&](int lo, int hi) { //@2
        while (lo < hi) { //@3
            swap(a[lo], a[hi]); //@4
            lo++, hi--; //@5
        }
    };
    k %= a.size(); //@6
    flip(0, a.size() - 1); //@7
    flip(0, k - 1); //@8
    flip(k, a.size() - 1); //@9
    return a; //@10
}
--- show(rotateArray({1,2,3,4,5,6,7},3));

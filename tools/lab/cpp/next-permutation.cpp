vector<int> nextPermutation(vector<int> a) {
    int i = a.size() - 2; //@2
    while (i >= 0 && a[i] >= a[i + 1]) //@3
        i--; //@4
    if (i >= 0) { //@5
        int j = a.size() - 1; //@6
        while (a[j] <= a[i]) //@7
            j--; //@8
        swap(a[i], a[j]); //@9
    }
    reverse(a.begin() + i + 1, a.end()); //@10
    return a; //@11
}
--- show(nextPermutation({1,3,5,4,2}));

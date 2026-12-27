vector<int> removeDuplicates(vector<int> a) {
    int keep = 1; //@2
    for (int i = 1; i < a.size(); i++) { //@3
        if (a[i] != a[keep - 1]) { //@4
            a[keep] = a[i]; //@5
            keep++; //@6
        }
    }
    a.resize(keep); //@7
    return a;
}
--- show(removeDuplicates({1,1,2,3,3,3,4}));

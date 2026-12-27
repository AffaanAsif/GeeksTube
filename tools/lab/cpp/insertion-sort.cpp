vector<int> insertionSort(vector<int> a) {
    for (int i = 1; i < a.size(); i++) { //@2
        int x = a[i], j = i; //@3
        while (j > 0 && a[j - 1] > x) { //@4
            a[j] = a[j - 1]; //@5
            j--; //@6
        }
        a[j] = x; //@7
    }
    return a; //@8
}
--- show(insertionSort({5,2,8,1,6}));

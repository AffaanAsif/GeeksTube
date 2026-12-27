vector<int> selectionSort(vector<int> a) {
    for (int i = 0; i + 1 < a.size(); i++) { //@2
        int m = i; //@3
        for (int j = i + 1; j < a.size(); j++) //@4
            if (a[j] < a[m]) //@5
                m = j; //@6
        swap(a[i], a[m]); //@7
    }
    return a; //@8
}
--- show(selectionSort({5,2,8,1,6}));

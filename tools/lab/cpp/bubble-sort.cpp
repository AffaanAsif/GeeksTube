vector<int> bubbleSort(vector<int> a) {
    int n = a.size(); //@2
    for (int i = 0; i < n - 1; i++) { //@3
        for (int j = 0; j < n - 1 - i; j++) //@4
            if (a[j] > a[j + 1]) //@5
                swap(a[j], a[j + 1]); //@6
        int done = n - 1 - i; //@7
    }
    return a; //@8
}
--- show(bubbleSort({5,2,8,1,6}));

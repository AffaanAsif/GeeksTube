vector<int> bubbleSort(vector<int> a) {
    int n = a.size(); //@2
    for (int i = 0; i < n - 1; i++) { //@3
        bool swapped = false; //@4
        for (int j = 0; j < n - i - 1; j++) { //@5
            if (a[j] > a[j + 1]) { //@6
                swap(a[j], a[j + 1]); //@7
                swapped = true; //@8
            }
        }
        if (!swapped) //@9
            break; //@10
    }
    return a; //@11
}
--- show(bubbleSort({5,2,8,1,6}));

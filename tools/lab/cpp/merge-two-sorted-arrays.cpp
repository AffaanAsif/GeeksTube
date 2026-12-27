vector<int> mergeArrays(vector<int> a, int m, vector<int> b, int n) {
    int i = m - 1, j = n - 1, k = m + n - 1; //@2
    while (j >= 0) { //@3
        if (i >= 0 && a[i] > b[j]) { //@4
            a[k] = a[i]; //@5
            i--; //@6
        } else { //@7
            a[k] = b[j]; //@8
            j--; //@9
        }
        k--; //@10
    }
    return a; //@11
}
--- show(mergeArrays({1,4,7,0,0,0},3,{2,5,6},3));

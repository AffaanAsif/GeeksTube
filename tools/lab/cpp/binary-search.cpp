int binarySearch(vector<int> a, int target) {
    int lo = 0, hi = a.size() - 1; //@2
    while (lo <= hi) { //@3
        int mid = (lo + hi) / 2; //@4
        if (a[mid] == target) //@5
            return mid; //@6
        if (a[mid] < target) //@7
            lo = mid + 1; //@8
        else //@9
            hi = mid - 1; //@10
    }
    return -1; //@11
}
--- show(binarySearch({2,5,8,12,16,23,38,56,72,91},23));

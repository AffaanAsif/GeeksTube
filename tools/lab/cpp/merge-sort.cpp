vector<int> mergeSort(vector<int> a) {
    if (a.size() <= 1) //@2
        return a; //@3
    int mid = a.size() / 2; //@4
    vector<int> left = mergeSort({a.begin(), a.begin() + mid}); //@5
    vector<int> right = mergeSort({a.begin() + mid, a.end()});
    vector<int> out; //@6
    int i = 0, j = 0;
    while (i < left.size() && j < right.size()) { //@7
        if (left[i] <= right[j]) { //@8
            out.push_back(left[i]); //@9
            i++; //@10
        } else { //@11
            out.push_back(right[j]); //@12
            j++; //@13
        }
    }
    out.insert(out.end(), left.begin() + i, left.end()); //@14
    out.insert(out.end(), right.begin() + j, right.end());
    return out;
}
--- show(mergeSort({5,2,8,1,6,3}));

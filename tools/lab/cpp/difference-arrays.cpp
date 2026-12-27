vector<int> applyChanges(int n, vector<array<int, 3>> changes) {
    vector<int> diff(n + 1, 0); //@2
    for (auto [a, b, amount] : changes) { //@3
        diff[a] += amount; //@4
        diff[b + 1] -= amount; //@5
    }
    vector<int> out; //@6
    int running = 0;
    for (int i = 0; i < n; i++) { //@7
        running += diff[i]; //@8
        out.push_back(running); //@9
    }
    return out; //@10
}
--- show(applyChanges(6,{{1,3,2},{2,5,3},{0,1,1}}));

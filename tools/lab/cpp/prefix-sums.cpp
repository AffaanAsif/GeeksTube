vector<int> rangeSums(vector<int> nums, vector<pair<int, int>> questions) {
    vector<int> total = {0}; //@2
    for (int x : nums) //@3
        total.push_back(total.back() + x); //@4
    vector<int> answers; //@5
    for (auto [a, b] : questions) //@6
        answers.push_back(total[b + 1] - total[a]); //@7
    return answers; //@8
}
--- show(rangeSums({3,1,4,1,5,9},{{0,2},{2,4},{1,5}}));

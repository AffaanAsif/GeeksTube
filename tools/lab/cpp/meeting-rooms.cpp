bool canAttend(vector<vector<int>> meetings) {
    sort(meetings.begin(), meetings.end()); //@2
    for (int i = 1; i < meetings.size(); i++) { //@3
        int end = meetings[i - 1][1], start = meetings[i][0]; //@4
        if (start < end) //@5
            return false; //@6
    }
    return true; //@7
}
--- show(canAttend({{13,15},{9,10},{14,16},{10,12}}));

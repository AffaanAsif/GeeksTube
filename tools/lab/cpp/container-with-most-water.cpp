int maxWater(vector<int> walls) {
    int left = 0, right = walls.size() - 1, best = 0; //@2
    while (left < right) { //@3
        int height = min(walls[left], walls[right]); //@4
        int area = height * (right - left); //@5
        best = max(best, area); //@6
        if (walls[left] < walls[right]) //@7
            left++; //@8
        else //@9
            right--; //@10
    }
    return best; //@11
}
--- show(maxWater({1,8,6,2,5,4,8,3,7}));

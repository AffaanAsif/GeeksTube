bool isPalindrome(int n) {
    if (n < 0 || (n % 10 == 0 && n)) //@2
        return false; //@3
    int half = 0; //@4
    while (n > half) { //@5
        half = half * 10 + n % 10; //@6
        n /= 10; //@7
    }
    return n == half || n == half / 10; //@8
}
--- show(isPalindrome(12321));

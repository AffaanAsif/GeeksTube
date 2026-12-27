int factorial(int n) {
    if (n <= 1) //@2
        return 1; //@3
    int smaller = factorial(n - 1); //@4
    return n * smaller; //@5
}
--- show(factorial(5));

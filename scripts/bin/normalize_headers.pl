#!/usr/bin/env perl
use strict;
use warnings;

# Ensures every script passed as an argument starts with a clean newline-terminated header
# and strips trailing carriage returns from Termux/editor pastes.
for my $file (@ARGV) {
    open my $in, '<:raw', $file or die "Cannot open $file: $!\n";
    local $/;
    my $data = <$in>;
    close $in;
    $data =~ s/\r\n/\n/g;
    $data =~ s/\r/\n/g;
    open my $out, '>:raw', $file or die "Cannot write $file: $!\n";
    print {$out} $data;
    close $out;
}

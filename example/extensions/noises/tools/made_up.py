"""Stands in for a tool of this made-up skill. It only repeats what it was given."""
import sys

print("A made-up tool of the example. It was given:", *sys.argv[1:] or ["nothing"])

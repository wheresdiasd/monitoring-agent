"""A tool for arithmetic, so the model doesn't have to do it in its head."""

import ast
import operator

from langchain_core.tools import tool

OPERATORS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.USub: operator.neg,
}


def evaluate(node) -> float:
    """Work out one piece of the expression. Anything but plain arithmetic is refused."""
    if isinstance(node, ast.Constant) and type(node.value) in (int, float):
        return node.value
    if isinstance(node, ast.BinOp) and type(node.op) in OPERATORS:
        return OPERATORS[type(node.op)](evaluate(node.left), evaluate(node.right))
    if isinstance(node, ast.UnaryOp) and type(node.op) in OPERATORS:
        return OPERATORS[type(node.op)](evaluate(node.operand))
    raise ValueError("use only numbers, + - * / and brackets")


@tool
def calculate(expression: str) -> str:
    """Work out an arithmetic expression, such as "(120 + 80) / 400 * 100".

    Use this for totals, differences, shares and percentages.

    Args:
        expression: Numbers with + - * / and brackets. No units, commas or names.
    """
    try:
        return f"{evaluate(ast.parse(expression, mode='eval').body):.6g}"
    except (ValueError, SyntaxError, ZeroDivisionError, RecursionError, OverflowError) as e:
        return f"Error: could not work out '{expression}' ({e})."

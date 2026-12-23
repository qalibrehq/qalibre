// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Souvenirs} from "../src/Souvenirs.sol";
import {Guestbook, ISouvenirs} from "../src/Guestbook.sol";

interface Vm {
    function prank(address) external;
    function expectRevert(bytes4) external;
}

contract GuestbookTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    Souvenirs s;
    Guestbook g;
    address visitor = address(0xBEEF);

    function setUp() public {
        s = new Souvenirs(address(this));
        g = new Guestbook(ISouvenirs(address(s)), 1);
        s.setMinter(address(g), 1, true, "ipfs://guestbook");
    }

    function testSignGivesOneSouvenir() public {
        vm.prank(visitor);
        require(g.sign("hello from Qali") == 1, "number");
        require(s.balanceOf(visitor, 1) == 1, "souvenir");
        require(g.visits() == 1, "visits");
    }

    function testCannotSignTwice() public {
        vm.prank(visitor);
        g.sign("one");
        vm.expectRevert(Guestbook.AlreadySigned.selector);
        vm.prank(visitor);
        g.sign("two");
    }

    function testOnlyMinterMints() public {
        vm.expectRevert(Souvenirs.NotMinter.selector);
        vm.prank(visitor);
        s.mint(visitor, 1, 1);
    }

    function testOnlyOwnerSetsMinter() public {
        vm.expectRevert(Souvenirs.NotOwner.selector);
        vm.prank(visitor);
        s.setMinter(visitor, 1, true, "");
    }

    function testTransferNeedsApproval() public {
        vm.prank(visitor);
        g.sign("hi");
        vm.expectRevert(Souvenirs.NotAuthorized.selector);
        s.safeTransferFrom(visitor, address(0xCAFE), 1, 1, "");
        vm.prank(visitor);
        s.safeTransferFrom(visitor, address(0xCAFE), 1, 1, "");
        require(s.balanceOf(address(0xCAFE), 1) == 1, "moved");
    }
}
